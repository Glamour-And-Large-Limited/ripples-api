locals {
  tags = {
    Environment = var.environment
    Name        = "${var.name_prefix}-db-jump"
  }
}

data "aws_ssm_parameter" "al2023_arm" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
}

resource "aws_iam_role" "jump" {
  name = "${var.name_prefix}-db-jump"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "ec2.amazonaws.com" }
    }]
  })

  tags = local.tags
}

resource "aws_iam_role_policy_attachment" "ssm" {
  role       = aws_iam_role.jump.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "jump" {
  name = "${var.name_prefix}-db-jump"
  role = aws_iam_role.jump.name
  tags = local.tags
}

resource "aws_security_group" "jump" {
  name        = "${var.name_prefix}-db-jump"
  description = "Private Session Manager jump host for Postgres"
  vpc_id      = var.vpc_id

  egress {
    description = "Session Manager"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description     = "Postgres"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [var.rds_security_group_id]
  }

  tags = local.tags
}

resource "aws_vpc_security_group_ingress_rule" "rds_from_jump" {
  security_group_id            = var.rds_security_group_id
  description                  = "From the database jump host"
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
  referenced_security_group_id = aws_security_group.jump.id
}

resource "aws_instance" "jump" {
  ami                    = data.aws_ssm_parameter.al2023_arm.value
  instance_type          = var.instance_type
  subnet_id              = var.subnet_id
  vpc_security_group_ids = [aws_security_group.jump.id]
  iam_instance_profile   = aws_iam_instance_profile.jump.name

  associate_public_ip_address = false

  metadata_options {
    http_endpoint = "enabled"
    http_tokens   = "required"
  }

  root_block_device {
    encrypted   = true
    volume_type = "gp3"
    volume_size = 8
  }

  tags = local.tags

  depends_on = [aws_iam_role_policy_attachment.ssm]
}
